export type ID = string
export type LeadStatus = 'New'|'Contacted'|'Counselling'|'Interested'|'Admission'|'Not Interested'
export type LeadSource = 'Walk-in'|'Website'|'Google'|'Instagram'|'Referral'
export interface WalkIn { id: ID; name: string; mobile: string; email: string; course: string; qualification: string; location: string; source: LeadSource; counsellor: string; enquiryDate: string; remarks: string; followUpDate: string; status: LeadStatus }
export type Mode = 'Online'|'Offline'|'Hybrid'
export interface Student { id: ID; name: string; photo?: string; mobile: string; email: string; dob: string; gender: 'Male'|'Female'|'Other'; address: string; qualification: string; course: string; duration: string; joiningDate: string; batchId: ID; mode: Mode; counsellor: string; status: 'Active'|'Completed'|'Dropped'|'On Hold'; walkInId?: ID }
export interface Batch { id: ID; course: string; name: string; startDate: string; endDate: string; timing: string; days: string[]; trainerId: ID; capacity: number; status: 'Upcoming'|'Running'|'Completed' }
export type EmployeeType = 'Trainer'|'Developer'|'Designer'|'Video Editor'|'Digital Marketing'|'Counsellor'
export interface Employee { id: ID; name: string; type: EmployeeType; email: string; mobile: string; status: 'Active'|'Inactive' }
