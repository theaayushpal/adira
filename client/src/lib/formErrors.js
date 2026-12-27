/** Turns the API's [{ field, message }] list into { field: message }, keeping the first per field. */
export function fieldErrors(error) {
  const result = {};
  for (const { field, message } of error?.errors ?? []) {
    if (field && !(field in result)) result[field] = message;
  }
  return result;
}
