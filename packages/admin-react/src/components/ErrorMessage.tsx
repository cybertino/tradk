import { defineSlot } from '../features/slots/utils/slots.js';

export interface ErrorMessageProps {
  message: string;
}

export function DefaultErrorMessage({ message }: ErrorMessageProps) {
  return (
    <div className="tradk-error" role="alert">
      {message}
    </div>
  );
}

export const ErrorMessage = defineSlot('ErrorMessage', DefaultErrorMessage);
