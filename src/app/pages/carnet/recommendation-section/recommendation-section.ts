import { Component, input } from '@angular/core';
import { RecommendationLine } from '../../../core/utils/carnet-document';
import { wazeUrl } from '../../../core/utils/carnet-navigation';
import { linkParts, richSpans } from '../../../core/utils/rich-text';
import { RichText } from '../rich-text/rich-text';
import { FullPageImage } from '../full-page-image/full-page-image';
import { WazeQr } from './waze-qr';

@Component({
  selector: 'app-recommendation-section',
  standalone: true,
  imports: [RichText, WazeQr, FullPageImage],
  templateUrl: './recommendation-section.html',
  styleUrl: './recommendation-section.scss',
})
export class RecommendationSection {
  readonly heading = input('Activités dans la région');
  readonly body = input('');
  readonly rows = input<RecommendationLine[]>([]);
  readonly kind = input<'activities' | 'restaurants'>('activities');
  readonly mediaPublicBase = input<string | null>(null);
  readonly mediaPrivateBase = input<string | null>(null);

  groups(): { zone: string; rows: RecommendationLine[] }[] {
    const order: string[] = [];
    const buckets = new Map<string, RecommendationLine[]>();
    for (const row of this.rows()) {
      const zone = row.zoneName || '';
      const current = buckets.get(zone);
      if (!current) {
        order.push(zone);
        buckets.set(zone, [row]);
      } else {
        current.push(row);
      }
    }
    return order.map((zone) => ({ zone, rows: buckets.get(zone) ?? [] }));
  }

  nameSpans(name: string) {
    return richSpans(name).map((span) => ({
      ...span,
      parts: linkParts(span.text),
    }));
  }

  maps(row: RecommendationLine): string | null {
    if (!row.latitude || !row.longitude) return null;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${row.latitude},${row.longitude}`)}`;
  }

  waze(row: RecommendationLine): string | null {
    if (!row.latitude || !row.longitude) return null;
    return wazeUrl(`${row.latitude},${row.longitude}`);
  }
}
