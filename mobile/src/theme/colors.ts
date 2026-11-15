import { theme } from './theme';

export const colors = new Proxy({} as any, {
  get(_target, prop: string) {
    return (theme.colors as any)[prop];
  },
  set(_target, prop: string, value: any) {
    (theme.colors as any)[prop] = value;
    return true;
  },
});

export { theme };
