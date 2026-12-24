// Client-side validation with regular expressions (the server checks again).
const Validation = {
  clean: (value) => value.trim().replace(/\s+/g, ' '),
  username: (value) => /^[\p{L}\p{N}_ ]{2,20}$/u.test(value)
    ? '' : 'Use 2 to 20 characters: letters, numbers, spaces, or underscores.',
  message: (value) => /^[\s\S]{1,500}$/u.test(value.trim())
    ? '' : 'Messages must be 1 to 500 characters.'
};
