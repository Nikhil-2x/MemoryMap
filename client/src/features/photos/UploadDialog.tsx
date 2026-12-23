import { MAX_FILES_PER_BATCH, SUPPORTED_MIME_TYPES } from '@memorymap/shared';
import { CircleAlert, CircleCheck, Copy, ImagePlus, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { Dialog } from '../../components/common/Dialog';
import { formatBytes, plural } from '../../utils/format';
import { useSession } from '../auth/useAuth';
import type { UploadItem } from './uploadQueue';
import { useUploadQueue } from './useUploadQueue';

export function UploadDialog({ onClose }: { onClose: () => void }) {
  const { data: user } = useSession();
  const { items, running, add, remove, start } = useUploadQueue();
  const [retainGps, setRetainGps] = useState(user?.retainGps ?? true);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const ready = items.filter((item) => item.status === 'ready').length;
  const failed = items.filter((item) => item.status === 'failed').length;
  const done = items.filter((item) => item.status === 'done').length;

  const addFiles = (files: FileList | null) => {
    const skipped = add([...(files ?? [])]);
    setNotice(
      skipped > 0
        ? `${plural(skipped, 'file')} left out. You can add ${MAX_FILES_PER_BATCH} at a time.`
        : '',
    );
  };

  return (
    <Dialog title="Add photographs" onClose={onClose}>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!running) addFiles(event.dataTransfer.files);
        }}
        className={`rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors ${dragging ? 'border-sage bg-sage-wash' : 'border-muted/50 bg-surface'}`}
      >
        <ImagePlus className="mx-auto text-sage" size={28} aria-hidden />
        <p className="mt-3 font-medium">Drop photographs here</p>
        <p className="mt-1 text-sm text-soft">
          JPEG, PNG or WebP, up to 10 MB each and {MAX_FILES_PER_BATCH} at a time
        </p>
        <Button
          variant="secondary"
          className="mt-4"
          disabled={running}
          onClick={() => input.current?.click()}
        >
          Choose files
        </Button>
        <input
          ref={input}
          type="file"
          multiple
          accept={SUPPORTED_MIME_TYPES.join(',')}
          aria-label="Choose photographs"
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            addFiles(event.target.files);
            // Lets the same file be chosen again after it is removed.
            event.target.value = '';
          }}
        />
      </div>
      {notice && (
        <p role="alert" className="mt-3 text-sm text-amber">
          {notice}
        </p>
      )}

      {items.length > 0 && (
        <ul className="mt-5 divide-y divide-line" aria-label="Selected files">
          {items.map((item) => (
            <UploadRow
              key={item.id}
              item={item}
              onRemove={running ? undefined : () => remove(item.id)}
            />
          ))}
        </ul>
      )}

      <div className="mt-5 rounded-lg bg-wash p-4">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={retainGps}
            disabled={running}
            onChange={(event) => setRetainGps(event.target.checked)}
            className="mt-1 size-4 accent-sage"
          />
          <span>
            <span className="font-medium">Keep the location stored in these files</span>
            <span className="mt-1 block text-sm text-soft">
              MemoryMap reads the date, GPS position and camera name, then stores a smaller copy
              with all embedded data removed. The original file is not kept, so this is not a
              backup. Untick to discard GPS.
            </span>
          </span>
        </label>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        <p aria-live="polite" className="mr-auto text-sm text-soft">
          {done > 0 && !running && (
            <>
              {plural(done, 'photograph')} added.{' '}
              <Link to="/review" onClick={onClose} className="font-medium text-sage-deep underline">
                Review missing details
              </Link>
            </>
          )}
        </p>
        <Button variant="secondary" onClick={onClose}>
          {done > 0 ? 'Done' : 'Cancel'}
        </Button>
        {(ready > 0 || failed > 0 || running) && (
          <Button busy={running} onClick={() => void start(retainGps)}>
            {running
              ? 'Uploading…'
              : ready > 0
                ? `Upload ${plural(ready + failed, 'photograph')}`
                : `Retry ${plural(failed, 'photograph')}`}
          </Button>
        )}
      </div>
    </Dialog>
  );
}

const STATUS_STYLE: Record<UploadItem['status'], string> = {
  ready: 'text-soft',
  uploading: 'text-soft',
  done: 'text-sage-deep',
  duplicate: 'text-amber',
  failed: 'text-brick',
  rejected: 'text-brick',
};

function statusText({ status, progress, message, file }: UploadItem): string {
  if (status === 'ready') return formatBytes(file.size);
  if (status === 'uploading')
    return progress < 100 ? `Uploading, ${progress}%` : 'Reading photograph…';
  return message;
}

function UploadRow({ item, onRemove }: { item: UploadItem; onRemove: (() => void) | undefined }) {
  const { file, status, progress, previewUrl } = item;
  return (
    <li className="flex items-center gap-3 py-3">
      {previewUrl ? (
        <img src={previewUrl} alt="" className="size-12 shrink-0 rounded-print object-cover" />
      ) : (
        <span className="size-12 shrink-0 rounded-print bg-wash" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{file.name}</p>
        <p className={`flex items-center gap-1.5 text-sm ${STATUS_STYLE[status]}`}>
          {status === 'done' && <CircleCheck size={15} aria-hidden />}
          {status === 'duplicate' && <Copy size={15} aria-hidden />}
          {(status === 'failed' || status === 'rejected') && <CircleAlert size={15} aria-hidden />}
          {statusText(item)}
        </p>
        {status === 'uploading' && (
          <progress
            value={progress}
            max={100}
            aria-label={`Upload progress for ${file.name}`}
            className="mt-1 h-1 w-full accent-sage"
          />
        )}
      </div>
      {onRemove && status !== 'done' && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${file.name}`}
          className="grid size-10 place-items-center rounded-md text-soft hover:bg-wash"
        >
          <X size={18} aria-hidden />
        </button>
      )}
    </li>
  );
}
