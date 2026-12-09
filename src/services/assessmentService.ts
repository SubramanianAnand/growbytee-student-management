import seed from '../data/performance.json'
import type { Assessment } from '../types/records'
import { createService } from './mockStore'

export const assessmentService = createService<Assessment>('performance', seed as Assessment[], 'PRF-')