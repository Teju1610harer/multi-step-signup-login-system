
import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {

  getHealth() {
    return {
      success: true,
      message: 'Signup Login API is running!',
      status: 'OK',
    };
  }

}
