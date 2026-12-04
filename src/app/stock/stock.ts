import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ToastService } from '../shared/services/toast.service';
import { LoaderComponent } from '../shared/component/loader.component';
import { ConfirmDialogComponent } from '../shared/component/confirm-dialog.component';
import { PagerComponent } from '../shared/component/pager.component';
import { createPaging } from '../shared/utils/paging.util';
import { todayIso } from '../shared/utils/date.util';

export interface StockItem {
  id: number;
  name: string;
  category: string | null;
  unit: string;
  minLevel: number;
  active: boolean;
  onHand: number;
  low: boolean;
}

export interface StockMovement {
  id: number;
  itemId: number;
  itemName: string;
  unit: string;
  kind: 'IN' | 'OUT';
  quantity: number;
  unitPrice: number | null;
  party: string | null;
  moveDate: string;
  note: string | null;
  createdBy: string | null;
}

interface ItemDraft {
  id: number | null;
  name: string;
  category: string;
  unit: string;
  minLevel: number;
  active: boolean;
}

interface MoveDraft {
  item: StockItem;
  kind: 'IN' | 'OUT';
  quantity: number | null;
  unitPrice: number | null;
  party: string;
  moveDate: string;
  note: string;
}

@Component({
  imports: [FormsModule, DatePipe, LoaderComponent, ConfirmDialogComponent, PagerComponent],
  selector: 'app-stock',
  styleUrl: './stock.scss',
  templateUrl: './stock.html',
})
export class Stock implements OnInit {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private base = `${environment.apiUrl}/stock`;

  items = signal<StockItem[]>([]);
  movements = signal<StockMovement[]>([]);
  loading = signal(true);
  search = signal('');
  lowOnly = signal(false);
  historyItem = signal<StockItem | null>(null);
  itemDraft = signal<ItemDraft | null>(null);
  moveDraft = signal<MoveDraft | null>(null);
  deleting = signal<StockItem | null>(null);
  isSaving = signal(false);

  lowCount = computed(() => this.items().filter(i => i.low).length);
  shown = computed(() => {
    const q = this.search().toLowerCase().trim();
    return this.items().filter(i => (!this.lowOnly() || i.low) && (!q || i.name.toLowerCase().includes(q) || (i.category ?? '').toLowerCase().includes(q)));
  });
  paging = createPaging(() => this.shown(), () => [this.search(), this.lowOnly()]);
  movePaging = createPaging(() => this.movements(), () => this.historyItem(), 10);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.http.get<{ items: StockItem[] }>(`${this.base}/items`).subscribe({
      next: r => {
        this.items.set(r.items);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.toast.showError(err, 'Failed to load stock');
      },
    });
    this.loadMovements();
  }

  private loadMovements(): void {
    let params = new HttpParams();
    const h = this.historyItem();
    if (h) params = params.set('itemId', h.id);
    this.http.get<StockMovement[]>(`${this.base}/movements`, { params }).subscribe({
      next: list => this.movements.set(list),
      error: () => this.movements.set([]),
    });
  }

  showHistory(item: StockItem | null): void {
    this.historyItem.set(item);
    this.loadMovements();
  }

  addItem(): void {
    this.itemDraft.set({ id: null, name: '', category: '', unit: 'pcs', minLevel: 0, active: true });
  }

  editItem(i: StockItem): void {
    this.itemDraft.set({ id: i.id, name: i.name, category: i.category ?? '', unit: i.unit, minLevel: i.minLevel, active: i.active });
  }

  patchItem(change: Partial<ItemDraft>): void {
    const d = this.itemDraft();
    if (d) this.itemDraft.set({ ...d, ...change });
  }

  saveItem(): void {
    const d = this.itemDraft();
    if (!d) return;
    if (!d.name.trim()) {
      this.toast.show('Enter the item name.', 'error');
      return;
    }
    const body = { name: d.name.trim(), category: d.category.trim() || null, unit: d.unit.trim() || 'pcs', minLevel: Number(d.minLevel) || 0, active: d.active };
    this.isSaving.set(true);
    const call: Observable<StockItem> = d.id ? this.http.put<StockItem>(`${this.base}/items/${d.id}`, body) : this.http.post<StockItem>(`${this.base}/items`, body);
    call.subscribe({
      next: () => {
        this.isSaving.set(false);
        this.itemDraft.set(null);
        this.load();
      },
      error: err => {
        this.isSaving.set(false);
        this.toast.showError(err, 'Could not save');
      },
    });
  }

  confirmDelete(): void {
    const i = this.deleting();
    this.deleting.set(null);
    if (!i) return;
    this.http.delete<void>(`${this.base}/items/${i.id}`).subscribe({ next: () => this.load(), error: err => this.toast.showError(err, 'Could not delete') });
  }

  openMove(item: StockItem, kind: 'IN' | 'OUT'): void {
    this.moveDraft.set({ item, kind, quantity: null, unitPrice: null, party: '', moveDate: todayIso(), note: '' });
  }

  patchMove(change: Partial<MoveDraft>): void {
    const d = this.moveDraft();
    if (d) this.moveDraft.set({ ...d, ...change });
  }

  saveMove(): void {
    const d = this.moveDraft();
    if (!d) return;
    if (!d.quantity || d.quantity <= 0) {
      this.toast.show('Enter a quantity.', 'error');
      return;
    }
    this.isSaving.set(true);
    this.http.post<StockItem>(`${this.base}/movements`, {
      itemId: d.item.id, kind: d.kind, quantity: Number(d.quantity), unitPrice: d.kind === 'IN' && d.unitPrice ? Number(d.unitPrice) : null,
      party: d.party.trim() || null, moveDate: d.moveDate, note: d.note.trim() || null,
    }).subscribe({
      next: item => {
        this.isSaving.set(false);
        this.moveDraft.set(null);
        this.toast.show(`${item.name}: ${item.onHand} ${item.unit} in stock.`);
        this.load();
      },
      error: err => {
        this.isSaving.set(false);
        this.toast.showError(err, 'Could not save');
      },
    });
  }
}
