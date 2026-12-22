import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AttendanceApiService } from '../../attendance/services/attendance-api.service';
import { ClassSection } from '../../attendance/models/attendance.models';
import { ToastService } from '../../shared/services/toast.service';
import { LoaderComponent } from '../../shared/component/loader.component';
import { ConfirmDialogComponent } from '../../shared/component/confirm-dialog.component';
import { PagerComponent } from '../../shared/component/pager.component';
import { createPaging } from '../../shared/utils/paging.util';
import { ADMISSION_STATUSES, AdmissionService, Application, ApplicationForm, AdmissionStatus } from '../admission.service';

const blankForm = (): ApplicationForm => ({
  childName: '', dob: null, gender: null, classLevelId: null, fatherName: '', fatherOccupation: '', motherName: '',
  mobileNo: '', email: '', address: '', previousSchool: '', message: '',
});

@Component({
  imports: [FormsModule, RouterLink, DatePipe, NgClass, LoaderComponent, ConfirmDialogComponent, PagerComponent],
  selector: 'app-admission-list',
  styleUrl: './admission-list.scss',
  templateUrl: './admission-list.html',
})
export class AdmissionList implements OnInit {
  private api = inject(AdmissionService);
  private attendanceApi = inject(AttendanceApiService);
  private toast = inject(ToastService);

  readonly statuses = ADMISSION_STATUSES;
  readonly statusLabel = (s: string): string => ADMISSION_STATUSES.find(x => x.value === s)?.label ?? s;
  readonly applyLink = `${window.location.origin}/apply`;

  items = signal<Application[]>([]);
  counts = signal<Record<string, number>>({});
  loading = signal(true);
  filter = signal<AdmissionStatus | null>(null);
  query = signal('');
  sections = signal<ClassSection[]>([]);
  levels = signal<{ id: number; name: string }[]>([]);

  openId = signal<number | null>(null);
  editStatus = signal<AdmissionStatus>('NEW');
  editFollowUp = signal<string | null>(null);
  editNotes = signal('');
  isSaving = signal(false);

  yearSummary = signal<{ year: string; newAdmissions: number; returning: number } | null>(null);
  admitting = signal<Application | null>(null);
  admitSectionId = signal<number | null>(null);
  deleting = signal<Application | null>(null);
  form = signal<ApplicationForm | null>(null);
  paging = createPaging(() => this.items(), () => [this.filter(), this.query()], 10);

  ngOnInit(): void {
    this.load();
    this.attendanceApi.getClassSections().subscribe({
      next: list => this.sections.set(list),
      error: err => this.toast.showError(err, 'Failed to load classes'),
    });
    this.api.publicInfo().subscribe({ next: info => this.levels.set(info.classLevels), error: () => this.levels.set([]) });
  }

  load(): void {
    this.api.yearSummary().subscribe({
      next: s => this.yearSummary.set(s),
      error: () => this.yearSummary.set(null),
    });
    this.loading.set(true);
    this.api.list(this.filter(), this.query()).subscribe({
      next: result => {
        this.items.set(result.items);
        this.counts.set(result.counts);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.toast.showError(err, 'Failed to load applications');
      },
    });
  }

  setFilter(status: AdmissionStatus | null): void {
    this.filter.set(status);
    this.load();
  }

  total(): number {
    return Object.values(this.counts()).reduce((a, b) => a + b, 0);
  }

  statusClass(status: string): string {
    switch (status) {
      case 'NEW': return 'badge-info';
      case 'ADMITTED': return 'badge-success';
      case 'REJECTED': return '';
      default: return 'badge-warning';
    }
  }

  toggle(a: Application): void {
    if (this.openId() === a.id) {
      this.openId.set(null);
      return;
    }
    this.openId.set(a.id);
    this.editStatus.set(a.status);
    this.editFollowUp.set(a.followUpDate);
    this.editNotes.set(a.notes ?? '');
  }

  save(a: Application): void {
    this.isSaving.set(true);
    this.api.update(a.id, { status: this.editStatus(), followUpDate: this.editFollowUp() || null, notes: this.editNotes().trim() || null }).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.openId.set(null);
        this.load();
      },
      error: err => {
        this.isSaving.set(false);
        this.toast.showError(err, 'Could not save');
      },
    });
  }

  askAdmit(a: Application): void {
    this.admitting.set(a);
    this.admitSectionId.set(null);
  }

  admit(): void {
    const a = this.admitting();
    const sectionId = this.admitSectionId();
    if (!a || !sectionId) {
      this.toast.show('Choose a class and section.', 'error');
      return;
    }
    this.isSaving.set(true);
    this.api.admit(a.id, Number(sectionId)).subscribe({
      next: result => {
        this.isSaving.set(false);
        this.admitting.set(null);
        this.toast.show(`${a.childName} is now a student (roll no ${result.rollNo}).`);
        this.load();
      },
      error: err => {
        this.isSaving.set(false);
        this.toast.showError(err, 'Could not admit the child');
      },
    });
  }

  confirmDelete(): void {
    const a = this.deleting();
    this.deleting.set(null);
    if (!a) return;
    this.api.delete(a.id).subscribe({ next: () => this.load(), error: err => this.toast.showError(err, 'Could not delete') });
  }

  openForm(): void {
    this.form.set(blankForm());
  }

  patch(change: Partial<ApplicationForm>): void {
    const f = this.form();
    if (f) this.form.set({ ...f, ...change });
  }

  saveForm(): void {
    const f = this.form();
    if (!f) return;
    if (!f.childName.trim() || !/^\d{10}$/.test((f.mobileNo ?? '').replace(/\s+/g, ''))) {
      this.toast.show('Enter the child\'s name and a 10-digit mobile number.', 'error');
      return;
    }
    this.isSaving.set(true);
    this.api.create({ ...f, mobileNo: f.mobileNo.replace(/\s+/g, '') }).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.form.set(null);
        this.load();
      },
      error: err => {
        this.isSaving.set(false);
        this.toast.showError(err, 'Could not save');
      },
    });
  }

  copyLink(): void {
    navigator.clipboard?.writeText(this.applyLink).then(
      () => this.toast.show('Link copied. Share it on WhatsApp or your website.'),
      () => this.toast.show(this.applyLink),
    );
  }

  whatsapp(a: Application): string {
    const text = `Hello, this is regarding the admission enquiry for ${a.childName}.`;
    return `https://wa.me/91${a.mobileNo}?text=${encodeURIComponent(text)}`;
  }
}
