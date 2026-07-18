import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ModalController } from '@ionic/angular';
import { BrowserQRCodeReader, IScannerControls } from '@zxing/browser';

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
    <ion-content>
      <ion-grid style="height: 100%">
        <ion-row class="ion-justify-content-center ion-align-items-center" style="height: 100%">
          <ion-col size="12" size-md="8" size-lg="6" class="ion-text-center">
            @if (error) {
              <ion-card>
                <ion-card-content>{{ error }}</ion-card-content>
              </ion-card>
            }
            <video #video style="width: 100%; border-radius: 8px" muted playsinline></video>
          </ion-col>
        </ion-row>
      </ion-grid>
    </ion-content>
  `,
})
export class QrScannerModal implements AfterViewInit, OnDestroy {
  @ViewChild('video') video?: ElementRef<HTMLVideoElement>;
  error = '';
  private controls: IScannerControls | null = null;

  constructor(private modal: ModalController) {}

  async ngAfterViewInit(): Promise<void> {
    try {
      const reader = new BrowserQRCodeReader();
      this.controls = await reader.decodeFromVideoDevice(
        undefined,
        this.video!.nativeElement,
        (result) => {
          if (result) {
            this.controls?.stop();
            void this.modal.dismiss(result.getText(), 'scanned');
          }
        }
      );
    } catch {
      this.error = 'Camera unavailable. Allow camera access or use search instead.';
    }
  }

  ngOnDestroy(): void {
    this.controls?.stop();
  }

  dismiss(): void {
    this.controls?.stop();
    void this.modal.dismiss(null, 'cancel');
  }
}
