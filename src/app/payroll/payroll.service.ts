import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface PayrollEmployee {
  id: number;
  teacherId: number | null;
  name: string;
  designation: string | null;
  mobileNo: string | null;
  joiningDate: string | null;
  basic: number;
  allowances: number;
  fixedDeductions: number;
  bankDetails: string | null;
  active: boolean;
}

export type PayrollEmployeeRequest = Omit<PayrollEmployee, 'id' | 'teacherId'>;

export interface PayrollRun {
  id: number;
  month: string;
  status: 'DRAFT' | 'FINALIZED';
  workingDays: number;
  employees: number;
  totalNet: number;
  paid: number;
}

export interface PayrollItem {
  id: number;
  runId: number;
  employeeId: number;
  employeeName: string;
  designation: string | null;
  basic: number;
  allowances: number;
  bonus: number;
  fixedDeductions: number;
  otherDeductions: number;
  lopDays: number;
  lopDeduction: number;
  gross: number;
  totalDeductions: number;
  net: number;
  remarks: string | null;
  paidOn: string | null;
  paidMode: string | null;
}

export interface PayrollRunDetail {
  run: PayrollRun;
  schoolName: string;
  items: PayrollItem[];
}

export interface PayrollItemUpdate {
  bonus: number;
  otherDeductions: number;
  lopDays: number;
  remarks: string | null;
}

@Injectable({ providedIn: 'root' })
export class PayrollService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/payroll`;

  getEmployees(): Observable<PayrollEmployee[]> {
    return this.http.get<PayrollEmployee[]>(`${this.base}/employees`);
  }

  createEmployee(request: PayrollEmployeeRequest): Observable<PayrollEmployee> {
    return this.http.post<PayrollEmployee>(`${this.base}/employees`, request);
  }

  updateEmployee(id: number, request: PayrollEmployeeRequest): Observable<PayrollEmployee> {
    return this.http.put<PayrollEmployee>(`${this.base}/employees/${id}`, request);
  }

  deleteEmployee(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/employees/${id}`);
  }

  importTeachers(): Observable<{ added: number }> {
    return this.http.post<{ added: number }>(`${this.base}/employees/import-teachers`, {});
  }

  getRuns(): Observable<PayrollRun[]> {
    return this.http.get<PayrollRun[]>(`${this.base}/runs`);
  }

  getRun(id: number): Observable<PayrollRunDetail> {
    return this.http.get<PayrollRunDetail>(`${this.base}/runs/${id}`);
  }

  createRun(month: string): Observable<PayrollRunDetail> {
    return this.http.post<PayrollRunDetail>(`${this.base}/runs`, { month });
  }

  deleteRun(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/runs/${id}`);
  }

  finalizeRun(id: number): Observable<PayrollRunDetail> {
    return this.http.post<PayrollRunDetail>(`${this.base}/runs/${id}/finalize`, {});
  }

  markPaid(id: number, itemIds: number[], paidOn: string, mode: string): Observable<PayrollRunDetail> {
    return this.http.post<PayrollRunDetail>(`${this.base}/runs/${id}/pay`, { itemIds, paidOn, mode });
  }

  updateItem(id: number, request: PayrollItemUpdate): Observable<PayrollItem> {
    return this.http.put<PayrollItem>(`${this.base}/items/${id}`, request);
  }

  deleteItem(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/items/${id}`);
  }
}
