import seed from '../data/classReports.json'
import type { ClassReport } from '../types/records'
import { createService } from './mockStore'

export const classReportService = createService<ClassReport>('classReports', seed as ClassReport[], 'CR-')