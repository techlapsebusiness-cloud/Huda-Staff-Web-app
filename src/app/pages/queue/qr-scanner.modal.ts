import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ModalController } from '@ionic/angular';
import { BrowserQRCodeReader, IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';

const NATIVE_POLL_MS = 100;

interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<Array<{ rawValue?: string }>>;
}

type BarcodeDetectorCtor = new (options: { formats: string[] }) => BarcodeDetectorLike;

function barcodeDetectorCtor(): BarcodeDetectorCtor | undefined {
  const ctor = (globalThis as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  return typeof ctor === 'function' ? ctor : undefined;
}

async function nativeQrSupported(): Promise<BarcodeDetectorCtor | undefined> {
  const ctor = barcodeDetectorCtor();
  if (!ctor) return undefined;
  const getFormats = (
    ctor as unknown as { getSupportedFormats?: () => Promise<string[]> }
  ).getSupportedFormats;
  if (!getFormats) return ctor;
  try {
    const formats = await getFormats.call(ctor);
    return formats.includes('qr_code') ? ctor : undefined;
  } catch {
    return undefined;
  }
}

@Component({
  selector: 'app-qr-scanner-modal',
  standalone: true,
  imports: [CommonModule, IonicModule],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Scan check-in QR</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="dismiss()">Close</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="scanner-content">
      @if (error) {
        <ion-card class="error-card">
          <ion-card-content>{{ error }}</ion-card-content>
        </ion-card>
      } @else {
        <div class="scanner-wrap" [class.flash]="flashed">
          <video #video muted playsinline autoplay></video>
          <div class="viewfinder" aria-hidden="true"></div>
        </div>
        <p class="hint">Point at the booking QR — check-in happens automatically.</p>
      }
    </ion-content>
  `,
  styles: [
    `
      .scanner-content {
        --background: #111;
      }
      .error-card {
        margin: 24px 16px;
      }
      .scanner-wrap {
        position: relative;
        width: min(100%, 520px);
        margin: 24px auto 0;
        aspect-ratio: 3 / 4;
        overflow: hidden;
        border-radius: 12px;
        background: #000;
      }
      .scanner-wrap.flash::after {
        content: '';
        position: absolute;
        inset: 0;
        background: rgba(255, 255, 255, 0.45);
        pointer-events: none;
      }
      video {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .viewfinder {
        position: absolute;
        inset: 18% 14%;
        border: 2px solid rgba(255, 255, 255, 0.85);
        border-radius: 16px;
        box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.35);
        pointer-events: none;
      }
      .hint {
        margin: 16px 20px 24px;
        text-align: center;
        color: rgba(255, 255, 255, 0.78);
        font-size: 14px;
      }
    `,
  ],
})
export class QrScannerModal implements AfterViewInit, OnDestroy {
  @ViewChild('video') video?: ElementRef<HTMLVideoElement>;
  error = '';
  flashed = false;

  private controls: IScannerControls | null = null;
  private stream: MediaStream | null = null;
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private handled = false;

  constructor(private modal: ModalController) {}

  async ngAfterViewInit(): Promise<void> {
    if (!window.isSecureContext) {
      this.error =
        'Camera needs HTTPS or localhost. Open the staff app on a secure address to scan.';
      return;
    }
    const video = this.video?.nativeElement;
    if (!video) return;
    try {
      const Detector = await nativeQrSupported();
      if (Detector) {
        await this.startNative(video, Detector);
      } else {
        await this.startZxing(video);
      }
    } catch {
      this.error = 'Camera unavailable. Allow camera access or use search instead.';
      this.stopCamera();
    }
  }

  ngOnDestroy(): void {
    this.stopCamera();
  }

  dismiss(): void {
    this.stopCamera();
    void this.modal.dismiss(null, 'cancel');
  }

  private isCheckInPayload(text: string): boolean {
    const raw = text.trim();
    return (
      /AQR1\.[a-fA-F0-9]{24}\.\d{4}-\d{2}-\d{2}\.[a-fA-F0-9]{64}/.test(raw) ||
      /^[a-fA-F0-9]{24}$/.test(raw)
    );
  }

  private async startNative(video: HTMLVideoElement, Detector: BarcodeDetectorCtor): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    });
    video.srcObject = this.stream;
    await video.play();
    const detector = new Detector({ formats: ['qr_code'] });
    const tick = async () => {
      if (this.handled) return;
      try {
        if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
          const codes = await detector.detect(video);
          const hit = codes.find((c) => this.isCheckInPayload(c.rawValue ?? ''));
          if (hit?.rawValue) {
            await this.accept(hit.rawValue.trim());
            return;
          }
          if (codes.length) {
            this.error = 'That code is not an appointment QR.';
          }
        }
      } catch {
        // Keep scanning; a dropped frame is not fatal.
      }
      this.pollTimer = setTimeout(() => void tick(), NATIVE_POLL_MS);
    };
    void tick();
  }

  private async startZxing(video: HTMLVideoElement): Promise<void> {
    const hints = new Map<DecodeHintType, any>();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.QR_CODE]);
    hints.set(DecodeHintType.TRY_HARDER, true);
    hints.set(DecodeHintType.CHARACTER_SET, 'UTF-8');
    const reader = new BrowserQRCodeReader(hints, { delayBetweenScanAttempts: 0 });
    this.controls = await reader.decodeFromConstraints(
      {
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      },
      video,
      (result) => {
        const text = (result?.getText?.() ?? '').trim();
        if (!text) return;
        if (this.isCheckInPayload(text)) void this.accept(text);
        else this.error = 'That code is not an appointment QR.';
      }
    );
  }

  private async accept(text: string): Promise<void> {
    if (this.handled) return;
    this.handled = true;
    this.flashed = true;
    this.stopCamera();
    await new Promise((r) => setTimeout(r, 120));
    void this.modal.dismiss(text, 'scanned');
  }

  private stopCamera(): void {
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
    this.controls?.stop();
    this.controls = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }
}
