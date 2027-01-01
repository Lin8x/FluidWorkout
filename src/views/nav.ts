import { signal } from '@preact/signals';
export type Tab = 'today' | 'food' | 'train' | 'you';
export const tab = signal<Tab>('today');
