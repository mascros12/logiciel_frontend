import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { apiUrl } from '../config/api.config';
import { SeasonExtension, SeasonExtensionRequest } from '../models/season-extension.model';

export type SeasonExtensionTarget = 'hotels' | 'vehicles';

@Injectable({ providedIn: 'root' })
export class SeasonExtensionService {
  private http = inject(HttpClient);

  private url(target: SeasonExtensionTarget, id: string) {
    return apiUrl(`/${target}/${id}/seasons/extend`);
  }

  preview(target: SeasonExtensionTarget, id: string) {
    return this.http.get<SeasonExtension>(this.url(target, id));
  }

  apply(target: SeasonExtensionTarget, id: string, body: SeasonExtensionRequest) {
    return this.http.post<SeasonExtension>(this.url(target, id), body);
  }
}
