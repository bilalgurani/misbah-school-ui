import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Visitor {
  id: number;
  visitorName: string;
  mobileNo: string | null;
  purpose: string;
  meetingWith: string | null;
  people: number;
  inTime: string;
  outTime: string | null;
  notes: string | null;
}

export interface VisitorForm {
  visitorName: string;
  mobileNo: string;
  purpose: string;
  meetingWith: string;
  people: number;
  notes: string;
}

export interface CallEntry {
  id: number;
  callTime: string;
  direction: 'IN' | 'OUT';
  callerName: string;
  mobileNo: string | null;
  purpose: string;
  notes: string | null;
  followUpDate: string | null;
  done: boolean;
}

export interface CallForm {
  direction: 'IN' | 'OUT';
  callerName: string;
  mobileNo: string;
  purpose: string;
  notes: string;
  followUpDate: string | null;
}

@Injectable({ providedIn: 'root' })
export class FrontDeskService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/frontdesk`;

  getVisitors(date: string): Observable<Visitor[]> {
    return this.http.get<Visitor[]>(`${this.base}/visitors`, { params: new HttpParams().set('date', date) });
  }

  addVisitor(form: VisitorForm): Observable<Visitor> {
    return this.http.post<Visitor>(`${this.base}/visitors`, form);
  }

  checkOut(id: number): Observable<Visitor> {
    return this.http.post<Visitor>(`${this.base}/visitors/${id}/out`, {});
  }

  deleteVisitor(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/visitors/${id}`);
  }

  getCalls(date: string): Observable<CallEntry[]> {
    return this.http.get<CallEntry[]>(`${this.base}/calls`, { params: new HttpParams().set('date', date) });
  }

  getFollowUps(): Observable<CallEntry[]> {
    return this.http.get<CallEntry[]>(`${this.base}/calls/follow-ups`);
  }

  addCall(form: CallForm): Observable<CallEntry> {
    return this.http.post<CallEntry>(`${this.base}/calls`, form);
  }

  markDone(id: number): Observable<CallEntry> {
    return this.http.post<CallEntry>(`${this.base}/calls/${id}/done`, {});
  }

  deleteCall(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/calls/${id}`);
  }
}
