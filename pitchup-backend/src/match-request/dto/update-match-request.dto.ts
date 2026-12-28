import { CreateMatchRequestDto } from './create-match-request.dto';

// The app sends the whole form again, so the same rules apply as when posting.
export class UpdateMatchRequestDto extends CreateMatchRequestDto {}
