import seed from '../data/walkins.json'
import type { WalkIn } from '../types'
import { createService } from './mockStore'
export const walkinService = createService<WalkIn>('walkins', seed as WalkIn[], 'WI-')
