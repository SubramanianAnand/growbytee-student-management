import seed from '../data/fees.json'
import type { Fee } from '../types/records'
import { createService } from './mockStore'

export const feeService = createService<Fee>('fees', seed as Fee[], 'FEE-')