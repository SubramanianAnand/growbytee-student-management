import seed from '../data/allocations.json'
import type { Allocation } from '../types/records'
import { createService } from './mockStore'

export const allocationService = createService<Allocation>('allocations', seed as Allocation[], 'ALC-')