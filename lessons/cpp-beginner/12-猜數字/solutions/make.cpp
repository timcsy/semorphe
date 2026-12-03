#include <iostream>
#include <cstdlib>
#include <ctime>
using namespace std;
int main() {
    srand(time(0));
    int target = rand() % 100 + 1;
    cout << "猜一個 1 到 100 的數字，你有 7 次機會" << endl;
    int guess = 0;
    for (int i = 1; i <= 7; i++) {
        cin >> guess;
        if (guess == target) {
            cout << "中了！你猜了 " << i << " 次" << endl;
            break;
        }
        else if (guess > target) cout << "太大了" << endl;
        else cout << "太小了" << endl;
        cout << "還剩 " << 7 - i << " 次" << endl;
    }
    if (guess != target) cout << "沒機會了，答案是 " << target << endl;
    return 0;
}
