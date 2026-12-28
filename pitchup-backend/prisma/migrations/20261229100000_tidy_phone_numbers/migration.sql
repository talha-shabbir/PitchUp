-- Numbers used to be saved as typed. Write Pakistani mobiles as +923001234567,
-- like src/phone/phone.ts does for new ones. Any other number is left alone.
UPDATE "User"
SET "phone" = '+92' || right(regexp_replace("phone", '\D', '', 'g'), 10)
WHERE regexp_replace("phone", '\D', '', 'g') ~ '^(0092|920?|0)3\d{9}$';
