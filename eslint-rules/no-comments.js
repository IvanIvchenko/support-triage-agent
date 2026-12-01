const DIRECTIVE =
  /^\s*(eslint-disable|eslint-enable|eslint-disable-line|eslint-disable-next-line|eslint\s|global\s|globals\s|@ts-expect-error|prettier-ignore)/;

export const noComments = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Disallow comments: name things clearly, and record decisions in docs/adr.' },
    messages: {
      noComments: 'No comments. Delete it, rename to make it unnecessary, or record the decision in docs/adr.',
    },
    schema: [],
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.type === 'Shebang' || DIRECTIVE.test(comment.value)) continue;
          context.report({ loc: comment.loc, messageId: 'noComments' });
        }
      },
    };
  },
};

export default { rules: { 'no-comments': noComments } };
