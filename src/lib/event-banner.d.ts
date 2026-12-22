export type EventBanner = { file: string; layout: string; hue: number; shop?: string };
export type EventInfo = { head: string; lines: string[]; age: string; shopLabel: string };
export declare const EVENT_BANNER_DIR: string;
export declare const EVENT_BANNER_W: number;
export declare const EVENT_BANNER_H: number;
export declare const EVENT_BANNER: Record<string, EventBanner>;
export declare const eventBannerOf: (route: string) => EventBanner | null;
export declare const eventBannerSrc: (file: string) => { jpg: string; w600: string; w1200: string };
export declare const eventBannerAlt: (event: EventInfo, nick: string, shop?: string) => string;
