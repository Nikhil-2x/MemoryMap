import { createContext, useContext } from 'react';

/** Opens the uploader from anywhere inside the signed-in layout. */
export const UploadContext = createContext<() => void>(() => undefined);
export const useOpenUploader = () => useContext(UploadContext);
