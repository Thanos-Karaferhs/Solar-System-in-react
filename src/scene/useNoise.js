import { useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import * as THREE from "three";

// A seamless cloud pattern. The sun, sky, comet and Saturn's rings all use it.
export function useNoise() {
  const image = useLoader(THREE.TextureLoader, "/assets/space/noise.webp");
  return useMemo(() => {
    const tile = image.clone();
    tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
    return tile;
  }, [image]);
}
