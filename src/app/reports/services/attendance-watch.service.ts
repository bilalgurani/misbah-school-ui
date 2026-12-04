import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type WatchRisk = 'HIGH' | 'MEDIUM';

export interface WatchStudent {
  id: number;
  name: string;
  rollNo: number | null;
  className: string;
  gender: string | null;
  mobileNo: string | null;
  fatherName: string | null;
  marked: number;
  present: number;
  absent: number;
  late: number;
  percent: number | null;
  streak: number;
  lastPresent: string | null;
  recentPercent: number | null;
  risk: WatchRisk;
  reasons: string[];
}

export interface GenderSummary {
  gender: string;
  students: number;
  percent: number | null;
  flagged: number;
  high: number;
}

export interface WatchReport {
  from: string;
  to: string;
  minPercent: number;
  streakDays: number;
  studentCount: number;
  flaggedCount: number;
  highCount: number;
  byGender: GenderSummary[];
  students: WatchStudent[];
}

@Injectable({ providedIn: 'root' })
export class AttendanceWatchService {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/reports/attendance/watch`;

  get(options: { classSectionId?: number | null; gender?: string | null; minPercent?: number | null; streakDays?: number | null }): Observable<WatchReport> {
    let params = new HttpParams();
    if (options.classSectionId) params = params.set('classSectionId', options.classSectionId);
    if (options.gender) params = params.set('gender', options.gender);
    if (options.minPercent) params = params.set('minPercent', options.minPercent);
    if (options.streakDays) params = params.set('streakDays', options.streakDays);
    return this.http.get<WatchReport>(this.url, { params });
  }
}
