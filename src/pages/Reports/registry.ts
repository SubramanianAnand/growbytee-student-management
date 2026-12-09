import type { ReportDef } from '../../types/reports'
import admissionReport from './definitions/admissionReport'
import attendanceReport from './definitions/attendanceReport'
import batchReport from './definitions/batchReport'
import classReport from './definitions/classReport'
import enquiryReport from './definitions/enquiryReport'
import feeReport from './definitions/feeReport'
import pendingFeeReport from './definitions/pendingFeeReport'
import performanceReport from './definitions/performanceReport'
import studentReport from './definitions/studentReport'
import taskReport from './definitions/taskReport'

// The list holds reports with different row types, so the row type is left open here
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const REPORTS: ReportDef<any>[] = [
    studentReport, admissionReport, enquiryReport, feeReport, pendingFeeReport,
    batchReport, attendanceReport, classReport, taskReport, performanceReport,
]