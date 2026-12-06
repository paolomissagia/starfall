import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { Loading } from '../ui/Loading';
import type { GameProps } from './types';

/**
 * Web: Skia runs on CanvasKit (WebAssembly), which must finish loading before
 * any Skia module is evaluated, so the game view is loaded lazily after it.
 * canvaskit.wasm is copied into public/ by `setup-skia-web` (see package.json).
 */
export default function Game(props: GameProps) {
  return (
    <WithSkiaWeb
      opts={{ locateFile: (file: string) => `/${file}` }}
      getComponent={() => import('./GameView')}
      componentProps={props}
      fallback={<Loading />}
    />
  );
}
