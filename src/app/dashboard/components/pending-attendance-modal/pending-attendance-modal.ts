import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PendingClassDto } from '../../models/dashboard.models';

/** Lists the classes that have not marked attendance today, with a link to mark each one. */
@Component({
  selector: 'app-pending-attendance-modal',
  imports: [RouterLink],
  styleUrl: './pending-attendance-modal.scss',
  templateUrl: './pending-attendance-modal.html',
})
export class PendingAttendanceModal {
  classes = input<PendingClassDto[]>([]);
  // The demo dashboard has no real pages to open, so the action column is hidden there.
  showActions = input<boolean>(true);
  closed = output<void>();
}
