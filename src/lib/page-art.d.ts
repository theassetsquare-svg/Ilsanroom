export interface PageArt { file: string; alt: string; caption: string }
export declare const artThemeOf: (route: string) => string;
export declare const pageArtSetOf: (route: string) => PageArt[];
export declare const pageFirstArtOf: (route: string) => PageArt | null;
export declare const pageTopArtOf: (route: string) => { hero: PageArt; moods: PageArt[] } | null;
export declare const insertPageArts: (body: string, route: string) => string;
export declare const PAGE_ART: Record<string, PageArt>;
export declare const pageArtOf: (route: string) => PageArt | null;
export declare const pageArtHtml: (art: PageArt, hero?: boolean) => string;
export declare const pageArtGalleryHtml: (arts: PageArt[]) => string;
