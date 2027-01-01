package io.github.lin8x.fluidworkout

import androidx.activity.result.ActivityResultLauncher
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.MealType
import androidx.health.connect.client.records.NutritionRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.units.Energy
import androidx.health.connect.client.units.Mass
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.time.Instant
import java.time.ZoneId
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

/** Writes foods by name and workouts to Health Connect, which the general health plugin does not do. */
@CapacitorPlugin(name = "FluidHealth")
class FluidHealth : Plugin() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val wanted = setOf(
        HealthPermission.getWritePermission(NutritionRecord::class),
        HealthPermission.getWritePermission(ExerciseSessionRecord::class),
    )
    private lateinit var ask: ActivityResultLauncher<Set<String>>
    private var waiting: PluginCall? = null

    override fun load() {
        ask = bridge.registerForActivityResult(PermissionController.createRequestPermissionResultContract()) { got ->
            waiting?.resolve(JSObject().put("granted", got.containsAll(wanted)))
            waiting = null
        }
    }

    override fun handleOnDestroy() = scope.cancel()

    private fun run(call: PluginCall, work: suspend (HealthConnectClient) -> Unit) {
        if (HealthConnectClient.getSdkStatus(context) != HealthConnectClient.SDK_AVAILABLE) return call.reject("Health Connect is not available")
        scope.launch {
            try { work(HealthConnectClient.getOrCreate(context)) } catch (e: Exception) { call.reject(e.message ?: "Health Connect refused the write", e) }
        }
    }

    @PluginMethod
    fun request(call: PluginCall) = run(call) { client ->
        if (client.permissionController.getGrantedPermissions().containsAll(wanted)) call.resolve(JSObject().put("granted", true))
        else { waiting?.reject("Replaced by a newer request"); waiting = call; ask.launch(wanted) }
    }

    @PluginMethod
    fun writeNutrition(call: PluginCall) = run(call) { client ->
        val start = Instant.ofEpochMilli(call.data.getLong("time"))
        val end = start.plusSeconds(60)
        val zone = ZoneId.systemDefault().rules
        fun grams(key: String): Mass? = if (call.data.isNull(key)) null else Mass.grams(call.data.getDouble(key).coerceAtLeast(0.0))
        client.insertRecords(listOf<Record>(NutritionRecord(
            startTime = start, startZoneOffset = zone.getOffset(start), endTime = end, endZoneOffset = zone.getOffset(end),
            name = call.getString("name"),
            mealType = when (call.getString("meal")) {
                "breakfast" -> MealType.MEAL_TYPE_BREAKFAST
                "lunch" -> MealType.MEAL_TYPE_LUNCH
                "dinner" -> MealType.MEAL_TYPE_DINNER
                else -> MealType.MEAL_TYPE_SNACK
            },
            energy = Energy.kilocalories(call.data.optDouble("kcal", 0.0).coerceAtLeast(0.0)),
            protein = grams("p"), totalCarbohydrate = grams("c"), totalFat = grams("f"),
            dietaryFiber = grams("fib"), sugar = grams("sug"), saturatedFat = grams("sat"),
            sodium = if (call.data.isNull("na")) null else Mass.milligrams(call.data.getDouble("na").coerceAtLeast(0.0)),
            metadata = Metadata.manualEntry(),
        )))
        call.resolve()
    }

    @PluginMethod
    fun writeExercise(call: PluginCall) = run(call) { client ->
        val start = Instant.ofEpochMilli(call.data.getLong("start"))
        val end = Instant.ofEpochMilli(call.data.getLong("end"))
        val zone = ZoneId.systemDefault().rules
        client.insertRecords(listOf<Record>(ExerciseSessionRecord(
            startTime = start, startZoneOffset = zone.getOffset(start), endTime = end, endZoneOffset = zone.getOffset(end),
            exerciseType = when (call.getString("kind")) {
                "walk" -> ExerciseSessionRecord.EXERCISE_TYPE_WALKING
                "run" -> ExerciseSessionRecord.EXERCISE_TYPE_RUNNING
                "ride" -> ExerciseSessionRecord.EXERCISE_TYPE_BIKING
                else -> ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING
            },
            title = call.getString("title"),
            metadata = Metadata.manualEntry(),
        )))
        call.resolve()
    }
}
