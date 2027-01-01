#!/bin/sh
# usage: fetch-exercise-images.sh <ids.txt> <tmp dir> <out dir>   (images: yuhonas/free-exercise-db, public domain)
B=https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises
while read -r id; do for n in 0 1; do echo "url=\"$B/$id/$n.jpg\""; echo "output=\"$2/$id.$n.jpg\""; done; done < "$1" > "$2/list"
curl -s -f --parallel --parallel-max 16 -K "$2/list"
while read -r id; do convert "$2/$id.0.jpg" "$2/$id.1.jpg" -resize 360x270^ -gravity center -extent 360x270 +append -quality 62 "$3/$id.webp"; done < "$1"
