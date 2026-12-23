// 3D를 그리는 속도를 재서, 계속 느리면 화질을 낮추라고 알려 준다.

/** 이만큼 이어서 재고 판단한다(장) */
export const METER_WINDOW = 36;
/** 한 장에 이보다 오래 걸리면 느린 것으로 본다(초당 25장) */
export const SLOW_FRAME_MS = 40;
/** 처음 몇 장은 준비 때문에 느리므로 세지 않는다 */
const WARM_UP = 6;
/** 이보다 길게 비면 이어 그린 것이 아니다(다른 창에 다녀온 경우 등) */
const BREAK_MS = 400;

export class FrameMeter {
  private last = 0;
  private skip = WARM_UP;
  private total = 0;
  private count = 0;
  /** 마지막으로 잰 평균(한 장에 걸린 ms) */
  average = 0;

  /** 움직이는 장면을 한 장 그릴 때마다 부른다. 화질을 낮춰야 하면 true */
  tick(now: number) {
    const gap = now - this.last;
    const continued = this.last > 0 && gap > 0 && gap < BREAK_MS;
    this.last = now;
    if (!continued) return false;
    if (this.skip > 0) {
      this.skip -= 1;
      return false;
    }
    this.total += gap;
    this.count += 1;
    if (this.count < METER_WINDOW) return false;
    this.average = this.total / this.count;
    this.total = 0;
    this.count = 0;
    return this.average > SLOW_FRAME_MS;
  }

  /** 멈췄다가 다시 그리거나 화질을 바꾼 뒤에는 처음부터 다시 잰다 */
  restart() {
    this.last = 0;
    this.skip = WARM_UP;
    this.total = 0;
    this.count = 0;
  }

  /** 움직임이 멈춘 동안은 시간을 재지 않는다 */
  pause() {
    this.last = 0;
  }
}
