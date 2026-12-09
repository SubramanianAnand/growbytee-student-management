import seed from '../data/batches.json'
import type { Batch } from '../types'
import { createService } from './mockStore'
export const batchService = createService<Batch>('batches', seed as Batch[], 'BAT-')
