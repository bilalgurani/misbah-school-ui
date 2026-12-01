import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ToastService } from '../../shared/services/toast.service';
import { LoaderComponent } from '../../shared/component/loader.component';
import { InrPipe } from '../../fees/utils/inr.pipe';
import { PayrollRunDetail, PayrollService } from '../payroll.service';

@Component({
  imports: [RouterLink, DatePipe, InrPipe, LoaderComponent],
  selector: 'app-payslips',
  styleUrl: './payslips.scss',
  templateUrl: './payslips.html',
})
export class Payslips implements OnInit {
  private api = inject(PayrollService);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);

  data = signal<PayrollRunDetail | null>(null);
  loading = signal(true);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.api.getRun(id).subscribe({
      next: d => {
        this.data.set(d);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.toast.showError(err, 'Failed to load payslips');
      },
    });
  }

  monthLabel(month: string): string {
    const [y, m] = month.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }

  print(): void {
    window.print();
  }
}
