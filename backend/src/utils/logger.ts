import process from 'node:process';

const formatTimestamp = (): string => new Date().toISOString();

const sanitizarArgumento = (arg: unknown): unknown => {
    if (typeof arg === 'string') {
        // Mascara CPFs com ou sem pontuação: preserva apenas os 2 últimos dígitos
        return arg.replace(/\b(\d{3})\.?(\d{3})\.?(\d{3})-?(\d{2})\b/g, '***.***.***-$4');
    }
    if (arg instanceof Error) {
        arg.message = sanitizarArgumento(arg.message) as string;
        if (arg.stack) {
            arg.stack = sanitizarArgumento(arg.stack) as string;
        }
        return arg;
    }
    if (arg && typeof arg === 'object') {
        try {
            const str = JSON.stringify(arg);
            const sanitizado = str
                .replace(/"cpf":\s*"\d{11}"/g, '"cpf":"***.***.***-**"')
                .replace(/\b(\d{3})\.?(\d{3})\.?(\d{3})-?(\d{2})\b/g, '***.***.***-$4');
            return JSON.parse(sanitizado);
        } catch {
            return arg;
        }
    }
    return arg;
};

const sanitizarArgs = (args: unknown[]): unknown[] => args.map(sanitizarArgumento);

const logger = {
    info: (message: string, ...args: unknown[]) => {
        console.log(`[${formatTimestamp()}] [INFO] ${sanitizarArgumento(message)}`, ...sanitizarArgs(args));
    },
    warn: (message: string, ...args: unknown[]) => {
        console.warn(`[${formatTimestamp()}] [WARN] ${sanitizarArgumento(message)}`, ...sanitizarArgs(args));
    },
    error: (message: string, ...args: unknown[]) => {
        console.error(`[${formatTimestamp()}] [ERROR] ${sanitizarArgumento(message)}`, ...sanitizarArgs(args));
    },
    debug: (message: string, ...args: unknown[]) => {
        if (process.env.NODE_ENV === 'development') {
            console.debug(`[${formatTimestamp()}] [DEBUG] ${sanitizarArgumento(message)}`, ...sanitizarArgs(args));
        }
    }
};

export default logger;
