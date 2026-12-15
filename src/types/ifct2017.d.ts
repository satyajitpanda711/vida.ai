declare module '@ifct2017/compositions' {
  export interface IFCTEntry {
    code: string;
    name: string;
    scie?: string;
    lang?: string;
    grup?: string;
    tags?: string;
    enerc?: number;
    protcnt?: number;
    choavldf?: number;
    fsugar?: number;
    fatce?: number;
    fasat?: number;
    fibtg?: number;
    na?: number;
    [key: string]: unknown;
  }

  export function load(): Promise<Map<string, IFCTEntry>>;
}
