import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { EnrollmentService } from '../../services/enrollment.service';
import { AcademicYearService } from '../../services/academic-year.service';
import { AcademicYear } from '../../models/academic-year.model';
import { PromotionItemDto, StudentEnrollment } from '../../models/enrollment.model';
import { AttendanceApiService } from '../../../attendance/services/attendance-api.service';
import { ClassSection } from '../../../attendance/models/attendance.models';
import { ToastService } from '../../../shared/services/toast.service';
import { LoaderComponent } from '../../../shared/component/loader.component';
import { ConfirmDialogComponent } from '../../../shared/component/confirm-dialog.component';

type Target = number | 'OUT' | null;
interface Row { section: ClassSection; students: (StudentEnrollment & { studentName?: string })[]; target: Target; }

@Component({
  imports: [FormsModule, LoaderComponent, ConfirmDialogComponent],
  selector: 'app-promote-students',
  styleUrls: ['./promote-students.scss', '../../shared/academic-shared.scss'],
  templateUrl: './promote-students.html',
})
export class PromoteStudents implements OnInit {
  private enrollments = inject(EnrollmentService);
  private yearService = inject(AcademicYearService);
  private attendanceApi = inject(AttendanceApiService);
  private toast = inject(ToastService);

  years = signal<AcademicYear[]>([]);
  targetYears = computed(() => {
    const current = this.years().find(y => y.current);
    return current ? this.years().filter(y => y.startDate > current.startDate) : [];
  });
  targetYearId = signal<number | null>(null);
  sections = signal<ClassSection[]>([]);
  rows = signal<Row[]>([]);
  detained = signal(new Set<number>());
  openId = signal<number | null>(null);
  loading = signal(true);
  saving = signal(false);
  confirming = signal(false);

  counts = computed(() => {
    let promoted = 0, passed = 0, detained = 0;
    for (const row of this.rows()) {
      for (const s of row.students) {
        if (this.detained().has(s.studentId)) detained++;
        else if (row.target === 'OUT') passed++;
        else promoted++;
      }
    }
    return { promoted, passed, detained, total: promoted + passed + detained };
  });
  ready = computed(() => !!this.targetYearId() && this.counts().total > 0 && this.rows().every(r => r.target !== null));
  message = computed(() => {
    const c = this.counts();
    return `Promote ${c.promoted}, keep ${c.detained} in the same class and pass out ${c.passed} student(s)? `
      + 'Passed-out students leave the current class lists immediately. This cannot be undone in one step.';
  });

  ngOnInit(): void {
    this.yearService.getAll().subscribe({
      next: years => {
        this.years.set(years);
        this.targetYearId.set(this.targetYears()[0]?.id ?? null);
      },
      error: err => this.toast.showError(err, 'Failed to load academic years.'),
    });
    this.attendanceApi.getClassSections().subscribe({
      next: sections => {
        this.sections.set(sections);
        this.load();
      },
      error: err => {
        this.loading.set(false);
        this.toast.showError(err, 'Failed to load classes.');
      },
    });
  }

  private load(): void {
    const sections = this.sections();
    if (!sections.length) {
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    forkJoin(sections.map(s => this.enrollments.getActiveEnrollmentsBySection(s.id))).subscribe({
      next: lists => {
        this.rows.set(sections.map((section, i) => ({
          section, students: lists[i], target: this.suggest(section),
        })).filter(r => r.students.length > 0));
        this.detained.set(new Set());
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.toast.showError(err, 'Failed to load students.');
      },
    });
  }

  /** Next class, same division. The final class passes out. */
  private suggest(section: ClassSection): Target {
    const levels = [...new Set(this.sections().map(s => s.levelName))];
    const next = levels[levels.indexOf(section.levelName) + 1];
    if (next === undefined) return 'OUT';
    const options = this.sections().filter(s => s.levelName === next);
    return options.find(s => s.division === section.division)?.id ?? (options.length === 1 ? options[0].id : null);
  }

  setTarget(row: Row, target: Target): void {
    this.rows.update(list => list.map(r => r === row ? { ...r, target } : r));
  }

  toggleDetained(studentId: number): void {
    this.detained.update(set => {
      const next = new Set(set);
      if (!next.delete(studentId)) next.add(studentId);
      return next;
    });
  }

  submit(): void {
    this.confirming.set(false);
    const year = this.targetYearId();
    if (!year || !this.ready()) return;

    const items: (PromotionItemDto & { name: string })[] = this.rows().flatMap(row => row.students.map(s => {
      const stays = this.detained().has(s.studentId);
      const out = !stays && row.target === 'OUT';
      return {
        studentId: s.studentId,
        currentEnrollmentId: s.id,
        targetClassSectionId: out ? null : stays ? row.section.id : row.target as number,
        targetRollNo: '',
        outcome: stays ? 'DETAINED' as const : out ? 'PASSED_OUT' as const : 'PROMOTED' as const,
        name: s.studentName ?? s.name ?? '',
      };
    }));
    // New roll numbers run alphabetically within each new class.
    const nextRoll = new Map<number, number>();
    for (const item of [...items].sort((a, b) => a.name.localeCompare(b.name))) {
      if (item.targetClassSectionId === null) continue;
      const roll = (nextRoll.get(item.targetClassSectionId) ?? 0) + 1;
      nextRoll.set(item.targetClassSectionId, roll);
      item.targetRollNo = String(roll);
    }

    this.saving.set(true);
    this.enrollments.promoteOrDetain({ targetAcademicYearId: year, items: items.map(({ name, ...item }) => item) }).subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.show('Promotion completed for the whole school.');
        this.load();
      },
      error: err => {
        this.saving.set(false);
        this.toast.showError(err, 'Failed to process promotions.');
      },
    });
  }
}
