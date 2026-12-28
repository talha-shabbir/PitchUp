-- Told to teams that challenged a match request when the host changes or cancels it.
ALTER TYPE "NotificationType" ADD VALUE 'REQUEST_CHANGED';
ALTER TYPE "NotificationType" ADD VALUE 'REQUEST_CANCELLED';
