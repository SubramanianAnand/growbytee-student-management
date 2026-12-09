import seed from '../data/tasks.json'
import type { Task } from '../types/records'
import { createService } from './mockStore'

export const taskService = createService<Task>('tasks', seed as Task[], 'TSK-')

const num = (id: string) => parseInt(id.slice(4), 10) || 0 // works for TSK-0001 and GRP-0001

/** Creates tasks in one step. grouped = true links them with a new shared groupId (a batch assignment). */
export function createTasks(items: Omit<Task, 'id' | 'groupId'>[], grouped: boolean) {
  return taskService.mutate(all => {
    let n = all.reduce((m, t) => Math.max(m, num(t.id)), 0)
    const g = all.reduce((m, t) => Math.max(m, t.groupId ? num(t.groupId) : 0), 0) + 1
    const groupId = grouped ? `GRP-${String(g).padStart(4, '0')}` : ''
    return [...items.map(i => ({ ...i, id: `TSK-${String(++n).padStart(4, '0')}`, groupId })), ...all]
  })
}

export const updateTasks = (ids: string[], patch: Partial<Task>) =>
  taskService.mutate(all => all.map(t => (ids.includes(t.id) ? { ...t, ...patch } : t)))

export const deleteTasks = (ids: string[]) => taskService.mutate(all => all.filter(t => !ids.includes(t.id)))