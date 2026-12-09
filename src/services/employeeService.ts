import seed from '../data/employees.json'
import type { Employee } from '../types'
import { createService } from './mockStore'
export const employeeService = createService<Employee>('employees', seed as Employee[], 'EMP-')
