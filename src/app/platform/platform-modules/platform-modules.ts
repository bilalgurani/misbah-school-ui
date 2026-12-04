import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ModulesService, PlatformModule } from '../modules.service';
import { ToastService } from '../../shared/services/toast.service';
import { LoaderComponent } from '../../shared/component/loader.component';

@Component({
  imports: [LoaderComponent],
  selector: 'app-platform-modules',
  styleUrl: './platform-modules.scss',
  templateUrl: './platform-modules.html',
})
export class PlatformModules implements OnInit {
  private api = inject(ModulesService);
  private toast = inject(ToastService);

  modules = signal<PlatformModule[]>([]);
  loading = signal(true);
  saving = signal<string | null>(null);

  onCount = computed(() => this.modules().filter(m => m.enabled).length);

  ngOnInit(): void {
    this.api.list().subscribe({
      next: list => {
        this.modules.set(list);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.toast.showError(err, 'Could not load the modules');
      },
    });
  }

  toggle(module: PlatformModule): void {
    if (this.saving()) return;
    this.saving.set(module.key);
    this.api.setEnabled(module.key, !module.enabled).subscribe({
      next: updated => {
        this.modules.update(list => list.map(m => (m.key === updated.key ? updated : m)));
        this.saving.set(null);
        this.toast.show(`${updated.label} switched ${updated.enabled ? 'on' : 'off'}.`);
      },
      error: err => {
        this.saving.set(null);
        this.toast.showError(err, 'Could not change the module');
      },
    });
  }
}
