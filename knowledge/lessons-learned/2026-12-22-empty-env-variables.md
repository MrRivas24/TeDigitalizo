# Empty environment variables are not missing variables

## What happened
The first Render deploy built correctly but the API refused to start with
"Invalid environment configuration: PORT must not be less than 1". A `PORT`
variable had been created in the Render dashboard with an empty value, which
overrides the `PORT` Render injects itself.

## Root cause
`validateEnv` converts values implicitly: an empty string became the number 0,
so the default (3000) never applied and the error message hid the real cause
(an empty variable).

## Fix
`validateEnv` drops empty-string values before validating: defaults apply to
optional variables, and required ones fail with their normal message.
Regression tests cover both cases.

## How to avoid it next time
- When validating configuration, normalize empty values before applying
  defaults or type conversion.
- On Render, do not define `PORT`: the platform injects it.
