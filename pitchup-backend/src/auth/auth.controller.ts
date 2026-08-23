import { Body, Controller, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
    constructor(private authService: AuthService) { }

    @Post('signup')
    signup(@Body() signupDto: SignupDto) {
        return this.authService.signup(signupDto);
    }

    @Post('login')
    login(@Body() loginDto: LoginDto) {
        return this.authService.login(loginDto);
    }
}

// Claude explanation for my own understanding

// Let's trace the entire life of one request, start to finish, in plain English — no new code, just walking through what 
// you already wrote.

// Someone hits "sign up" on the (eventual) app, sending a POST request to /auth/signup with { name, email, password }.

// 1. The request arrives at NestJS. NestJS looks at all your controllers to find one whose @Controller() prefix matches.
//  It sees @Controller('auth') on AuthController — so this request belongs there.

// 2. Inside AuthController, NestJS looks for a method whose decorator matches both the HTTP verb and the remaining path. 
// The request was POST /auth/signup. Your method has @Post('signup') — POST matches, 'signup' matches the part of the
//  URL after /auth. Found it — this is the method that runs.

// 3. Before your method's code even executes, NestJS looks at the parameter: @Body() signupDto: SignupDto. 
// It takes the raw JSON body from the request, and — because of the global validation pipe we're about 
// to enable — checks it against everything you wrote in SignupDto (@IsString(), @IsEmail(), @MinLength(8)). 
// If it fails, NestJS stops right here and sends back a 400 error. Your method body never runs at all on bad data.

// 4. If validation passes, your method body finally runs:

// typescript
// signup(@Body() signupDto: SignupDto) {
//   return this.authService.signup(signupDto);
// }

// signupDto is now a real, validated object — { name: "Talha", email: "talha@x.com", password: "..." }. 
// Your method does one thing: hands it off to this.authService.signup(...).

// 5. this.authService exists because of the constructor — remember, when the app started up 
// (way before this request ever came in), NestJS already created one instance of AuthService and stored it, 
// ready to be handed to anything that asks for it. Your controller asked for it in its constructor, 
// so NestJS gave it a reference — that's what this.authService is: a live reference to that one shared instance.

// 6. Whatever authService.signup(signupDto) returns (once we write it) gets returned by your controller method too — 
// and NestJS automatically converts that return value into the HTTP response sent back to whoever made the request.

// So the whole controller file's job, summarized as one sentence: "Define where signup requests come in, validate
//  the shape of the data automatically, then pass that data along to the service that does the real work, 
// and send back whatever the service produces."

// That's genuinely all auth.controller.ts is doing — it's a thin, wiring/routing layer, not where logic lives. 
// That's actually the pattern to internalize: controllers are traffic directors, services are workers.