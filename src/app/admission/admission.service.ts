import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export type AdmissionStatus = 'NEW' | 'CONTACTED' | 'VISIT' | 'ADMITTED' | 'REJECTED';

export const ADMISSION_STATUSES: { value: AdmissionStatus; label: string }[] = [
  { value: 'NEW', label: 'New' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'VISIT', label: 'Visit planned' },
  { value: 'ADMITTED', label: 'Admitted' },
  { value: 'REJECTED', label: 'Not joining' },
];

export interface Application {
  id: number;
  source: 'ONLINE' | 'OFFICE';
  childName: string;
  dob: string | null;
  gender: string | null;
  classLevelId: number | null;
  classLevelName: string | null;
  fatherName: string | null;
  fatherOccupation: string | null;
  motherName: string | null;
  mobileNo: string;
  email: string | null;
  address: string | null;
  previousSchool: string | null;
  message: string | null;
  status: AdmissionStatus;
  followUpDate: string | null;
  notes: string | null;
  studentId: number | null;
  createdOn: string;
}

export interface ApplicationList {
  counts: Record<string, number>;
  items: Application[];
}

export interface ApplicationForm {
  childName: string;
  dob: string | null;
  gender: string | null;
  classLevelId: number | null;
  fatherName: string | null;
  fatherOccupation: string | null;
  motherName: string | null;
  mobileNo: string;
  email: string | null;
  address: string | null;
  previousSchool: string | null;
  message: string | null;
}

export interface PublicInfo {
  schoolName: string;
  classLevels: { id: number; name: string }[];
}

@Injectable({ providedIn: 'root' })
export class AdmissionService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/admission`;

  list(status: string | null, q: string): Observable<ApplicationList> {
    let params = new HttpParams();
    if (status) params = params.set('status', status);
    if (q.trim()) params = params.set('q', q.trim());
    return this.http.get<ApplicationList>(this.base, { params });
  }

  create(form: ApplicationForm): Observable<Application> {
    return this.http.post<Application>(this.base, form);
  }

  update(id: number, body: { status: AdmissionStatus; followUpDate: string | null; notes: string | null }): Observable<Application> {
    return this.http.put<Application>(`${this.base}/${id}`, body);
  }

  admit(id: number, classSectionId: number): Observable<{ studentId: number; rollNo: number }> {
    return this.http.post<{ studentId: number; rollNo: number }>(`${this.base}/${id}/admit`, { classSectionId });
  }

  yearSummary(): Observable<{ year: string; newAdmissions: number; returning: number }> {
    return this.http.get<{ year: string; newAdmissions: number; returning: number }>(`${this.base}/year-summary`);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  publicInfo(): Observable<PublicInfo> {
    return this.http.get<PublicInfo>(`${environment.apiUrl}/public/admission/info`);
  }

  apply(form: ApplicationForm & { website: string }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${environment.apiUrl}/public/admission`, form);
  }
}
