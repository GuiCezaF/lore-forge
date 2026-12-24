import { Module } from '@nestjs/common';
import { CloudflareR2ObjectStorage } from './cloudflare-r2-object-storage';
import { R2_OBJECT_STORAGE } from './r2.constants';
import { getEnvironment } from '../config/environment';
import { InMemoryR2ObjectStorage } from './in-memory-r2-object-storage';

@Module({
  providers: [
    {
      provide: R2_OBJECT_STORAGE,
      useFactory: () =>
        getEnvironment().NODE_ENV === 'test'
          ? new InMemoryR2ObjectStorage()
          : new CloudflareR2ObjectStorage(),
    },
  ],
  exports: [R2_OBJECT_STORAGE],
})
export class R2Module {}
