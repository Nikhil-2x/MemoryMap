import { inputClass } from '../../components/common/Field';
import { useMemoryOptions } from './useMemories';

interface MemorySelectProps {
  value: string | undefined;
  onChange: (id: string) => void;
}

export function MemorySelect({ value, onChange }: MemorySelectProps) {
  const { data } = useMemoryOptions();
  return (
    <label className="text-sm">
      Memory
      <select
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        className={`${inputClass} mt-1`}
      >
        <option value="">Any</option>
        {data?.memories.map((memory) => (
          <option key={memory.id} value={memory.id}>
            {memory.title}
          </option>
        ))}
      </select>
    </label>
  );
}
