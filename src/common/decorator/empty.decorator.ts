import { Transform } from 'class-transformer';

// Empty Means Missing
export const EmptyToUndefined = () =>
  Transform(({ value, obj, key }: any) =>
    obj?.[key] === '' ? undefined : value,
  );
