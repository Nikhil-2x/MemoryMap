import { Button } from '../components/common/Button';
import { PageHeader } from '../components/common/States';
import { useToast } from '../components/common/toast';
import { useLogout, useSession, useSetRetainGps } from '../features/auth/useAuth';
import { errorMessage } from '../services/api';
import { formatInstant } from '../utils/format';

export default function SettingsPage() {
  const notify = useToast();
  const { data: user } = useSession();
  const logout = useLogout();
  const setRetainGps = useSetRetainGps();
  if (!user) return null;

  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" />
      <div className="space-y-12">
        <section>
          <h2 className="mb-4 text-2xl font-semibold">Account</h2>
          <dl className="grid grid-cols-[8rem_1fr] gap-y-2">
            <dt className="text-soft">Name</dt>
            <dd>{user.name}</dd>
            <dt className="text-soft">Email</dt>
            <dd className="break-all">{user.email}</dd>
            <dt className="text-soft">Joined</dt>
            <dd>{formatInstant(user.createdAt)}</dd>
          </dl>
          <Button
            variant="secondary"
            className="mt-5"
            busy={logout.isPending}
            onClick={() =>
              logout.mutate(undefined, { onError: (error) => notify(errorMessage(error), 'error') })
            }
          >
            Sign out
          </Button>
        </section>

        <section>
          <h2 className="mb-4 text-2xl font-semibold">Location privacy</h2>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={user.retainGps}
              disabled={setRetainGps.isPending}
              onChange={(event) =>
                setRetainGps.mutate(event.target.checked, {
                  onSuccess: () => notify('Preference saved'),
                  onError: (error) => notify(errorMessage(error), 'error'),
                })
              }
              className="mt-1 size-4 accent-sage"
            />
            <span>
              <span className="font-medium">Keep GPS positions found in new uploads</span>
              <span className="mt-1 block text-soft">
                When this is off, positions are discarded while the file is read and never stored.
                You can also decide for each upload. Photographs already added are not changed;
                clear their locations one by one from their details.
              </span>
            </span>
          </label>
        </section>

        <section className="space-y-3">
          <h2 className="mb-4 text-2xl font-semibold">What is stored</h2>
          <p>
            For each photograph: the filename, date and time taken, position, camera make and model,
            dimensions, file size, a fingerprint used to spot exact duplicates, and what you write
            yourself. Other data embedded in the file is ignored.
          </p>
          <p>
            MemoryMap keeps a reduced preview and thumbnail with all embedded data removed. The
            original file is discarded, so keep your own copy.
          </p>
          <p>
            Only your account can open your photographs. They are not end-to-end encrypted: whoever
            runs this server could read its database.
          </p>
          <p>
            Map backgrounds come from an outside provider, which receives your IP address and the
            area you are viewing. It never receives your photographs or their details.
          </p>
        </section>
      </div>
    </div>
  );
}
