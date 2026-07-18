import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

type Params = Record<string, string | number | boolean | undefined | null>;

/** Typed wrapper around project-scoped API calls (`/projects/{clinicSlug}/...`). */
@Injectable({ providedIn: 'root' })
export class ApiService {
  constructor(private http: HttpClient, private auth: AuthService) {}

  private projectUrl(path: string): string {
    const slug = this.auth.clinicSlug;
    return `${environment.apiBaseUrl}/projects/${slug}${path}`;
  }

  private toParams(params?: Params): HttpParams {
    let p = new HttpParams();
    for (const [k, v] of Object.entries(params ?? {})) {
      if (v !== undefined && v !== null && v !== '') p = p.set(k, String(v));
    }
    return p;
  }

  get<T>(path: string, params?: Params): Observable<T> {
    return this.http.get<T>(this.projectUrl(path), { params: this.toParams(params) });
  }

  post<T>(path: string, body?: unknown): Observable<T> {
    return this.http.post<T>(this.projectUrl(path), body ?? {});
  }

  patch<T>(path: string, body: unknown): Observable<T> {
    return this.http.patch<T>(this.projectUrl(path), body);
  }

  put<T>(path: string, body: unknown): Observable<T> {
    return this.http.put<T>(this.projectUrl(path), body);
  }

  delete<T>(path: string): Observable<T> {
    return this.http.delete<T>(this.projectUrl(path));
  }

  postForm<T>(path: string, form: FormData): Observable<T> {
    return this.http.post<T>(this.projectUrl(path), form);
  }
}
