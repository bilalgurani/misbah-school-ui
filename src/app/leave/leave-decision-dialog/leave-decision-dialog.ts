import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CoverAssignment, CoverLesson, LeaveBalanceItem, LeaveCover, LeaveRequest, LeaveService } from '../leave.service';
import { dayLabel } from '../leave.util';
import { ToastService } from '../../shared/services/toast.service';

@Component({
  imports: [FormsModule, DatePipe],
  selector: 'app-leave-decision-dialog',
  styleUrl: './leave-decision-dialog.scss',
  templateUrl: './leave-decision-dialog.html',
})
export class LeaveDecisionDialog implements OnInit {
  private leaveService = inject(LeaveService);
  private toast = inject(ToastService);

  request = input.required<LeaveRequest>();
  mode = input.required<'approve' | 'reject'>();
  decided = output<LeaveRequest>();
  closed = output<void>();

  readonly dayLabel = dayLabel;

  note = signal<string>('');
  isSaving = signal<boolean>(false);
  balanceLoading = signal<boolean>(true);
  balance = signal<LeaveBalanceItem | null>(null);
  tried = signal<boolean>(false);

  coverLoading = signal<boolean>(false);
  coverFailed = signal<boolean>(false);
  cover = signal<LeaveCover | null>(null);
  // Chosen cover teacher per lesson, keyed by "entryId|date".
  picks = signal<Record<string, number | null>>({});

  noteMissing = computed(() => this.mode() === 'reject' && this.note().trim().length === 0);

  groups = computed(() => {
    const byDate = new Map<string, CoverLesson[]>();
    for (const lesson of this.cover()?.lessons ?? []) {
      byDate.set(lesson.date, [...(byDate.get(lesson.date) ?? []), lesson]);
    }
    return [...byDate].map(([date, lessons]) => ({ date, lessons }));
  });
  lessonCount = computed(() => this.cover()?.lessons.length ?? 0);
  coveredCount = computed(() => (this.cover()?.lessons ?? []).filter(l => this.picks()[this.key(l)]).length);
  uncoveredCount = computed(() => this.lessonCount() - this.coveredCount());

  ngOnInit(): void {
    const request = this.request();
    this.leaveService.getBalance(request.teacherId, request.academicYearId).subscribe({
      next: (data) => {
        this.balance.set(data.balances.find(b => b.leaveTypeId === request.leaveTypeId) ?? null);
        this.balanceLoading.set(false);
      },
      error: () => this.balanceLoading.set(false),
    });
    if (this.mode() === 'approve') this.loadCover();
  }

  private loadCover(): void {
    this.coverLoading.set(true);
    this.leaveService.getCover(this.request().id).subscribe({
      next: (data) => {
        const picks: Record<string, number | null> = {};
        for (const lesson of data.lessons) picks[this.key(lesson)] = lesson.substituteTeacherId;
        this.picks.set(picks);
        this.cover.set(data);
        this.coverLoading.set(false);
      },
      error: () => {
        this.coverFailed.set(true);
        this.coverLoading.set(false);
      },
    });
  }

  key(lesson: CoverLesson): string {
    return `${lesson.entryId}|${lesson.date}`;
  }

  pick(lesson: CoverLesson, value: string | number | null): void {
    const id = value ? Number(value) : null;
    this.picks.update(p => ({ ...p, [this.key(lesson)]: id }));
  }

  time(value: string): string {
    return value.slice(0, 5);
  }

  close(): void {
    if (!this.isSaving()) this.closed.emit();
  }

  submit(): void {
    this.tried.set(true);
    if (this.noteMissing()) return;

    const request = this.request();
    const note = this.note().trim();
    const approving = this.mode() === 'approve';
    const covers: CoverAssignment[] = (this.cover()?.lessons ?? [])
      .filter(l => this.picks()[this.key(l)] && this.picks()[this.key(l)] !== l.substituteTeacherId)
      .map(l => ({ entryId: l.entryId, date: l.date, substituteTeacherId: this.picks()[this.key(l)]! }));
    this.isSaving.set(true);
    (approving ? this.leaveService.approve(request.id, note, covers) : this.leaveService.reject(request.id, note)).subscribe({
      next: (updated) => {
        this.isSaving.set(false);
        this.toast.show(approving ? 'Leave request approved.' : 'Leave request rejected.');
        this.decided.emit(updated);
      },
      error: (err) => {
        this.isSaving.set(false);
        this.toast.showError(err, approving ? 'Failed to approve the request' : 'Failed to reject the request');
      },
    });
  }
}
