import select from '@inquirer/select';

/** Asks a question with choices; resolves to the chosen index. */
export type Choose = (question: string, choices: string[]) => Promise<number>;

/**
 * Asks in the terminal (↑/↓ and Enter). Without one (CI, piped input)
 * there's nobody to answer, so it fails with the question instead of
 * guessing.
 */
export function terminalChoose(): Choose {
  return async (question, choices) => {
    if (!process.stdin.isTTY) {
      throw new Error(
        `${question}\nThis needs an answer: run the command in a terminal.`,
      );
    }

    try {
      return await select({
        message: question,
        choices: choices.map((name, index) => ({ name, value: index })),
      });
    } catch (error) {
      throw cancelled(error);
    }
  };
}

/** Ctrl+C in a prompt: stop without a stack trace. */
function cancelled(error: unknown): unknown {
  if (error instanceof Error && error.name === 'ExitPromptError') {
    return new Error('Cancelled: nothing was written.');
  }

  return error;
}
