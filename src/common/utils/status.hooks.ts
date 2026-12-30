import type { Schema } from 'mongoose';
import { DeleteStatusEnum } from '../enum/delete.enum.js';

// Soft Delete Hooks
export const addStatusHooks = (schema: Schema): void => {
  // Hide Archived
  schema.pre(['find', 'findOne', 'countDocuments'], function () {
    const query = this.getFilter() as Record<string, unknown>;
    if (query.paranoid !== false) {
      this.setQuery({ ...query, status: { $ne: DeleteStatusEnum.ARCHIVE } });
    }
  });

  // Delete Archived Only
  schema.pre(['deleteOne', 'deleteMany', 'findOneAndDelete'], function () {
    const query = this.getFilter() as Record<string, unknown>;
    if (query.force !== true) {
      this.setQuery({ ...query, status: DeleteStatusEnum.ARCHIVE });
    }
  });
};
