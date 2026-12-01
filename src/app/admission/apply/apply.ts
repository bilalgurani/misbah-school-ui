import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdmissionService, ApplicationForm, PublicInfo } from '../admission.service';

@Component({
  imports: [FormsModule],
  selector: 'app-apply',
  styleUrl: './apply.scss',
  templateUrl: './apply.html',
})
export class Apply implements OnInit {
  private api = inject(AdmissionService);

  info = signal<PublicInfo | null>(null);
  loadFailed = signal(false);
  sending = signal(false);
  done = signal(false);
  error = signal('');

  form = signal<ApplicationForm>({
    childName: '', dob: null, gender: null, classLevelId: null, fatherName: '', fatherOccupation: '', motherName: '',
    mobileNo: '', email: '', address: '', previousSchool: '', message: '',
  });

  // Hidden from people; automated form-fillers tend to fill it and are quietly ignored by the server.
  website = signal('');

  ngOnInit(): void {
    this.api.publicInfo().subscribe({
      next: info => this.info.set(info),
      error: () => this.loadFailed.set(true),
    });
  }

  patch(change: Partial<ApplicationForm>): void {
    this.form.set({ ...this.form(), ...change });
  }

  submit(): void {
    const f = this.form();
    this.error.set('');
    if (!f.childName.trim()) {
      this.error.set('Please enter the child\'s name.');
      return;
    }
    const mobile = (f.mobileNo ?? '').replace(/[\s-]/g, '');
    if (!/^\d{10}$/.test(mobile)) {
      this.error.set('Please enter a 10-digit mobile number.');
      return;
    }
    this.sending.set(true);
    this.api.apply({ ...f, mobileNo: mobile, website: this.website() }).subscribe({
      next: () => {
        this.sending.set(false);
        this.done.set(true);
      },
      error: err => {
        this.sending.set(false);
        this.error.set(err?.error?.message || 'Could not send the application. Please try again, or call the school.');
      },
    });
  }
}
